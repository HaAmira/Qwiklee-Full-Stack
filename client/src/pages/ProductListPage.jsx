import { useEffect, useState } from 'react';
import Axios from '../utils/Axios';
import SummaryApi from '../common/SummaryApi';
import { Link, useParams } from 'react-router-dom';
import AxiosToastError from '../utils/AxiosToastError';
import Loading from '../component/Loading';
import CardProduct from '../component/CardProduct';
import { useSelector } from 'react-redux';

const LIMIT = 8;

const ProductListPage = () => {
  const [data, setData] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [totalPage, setTotalPage] = useState(1);
  const [DisplaySubCatory, setDisplaySubCategory] = useState([]);

  const params = useParams();

  const AllSubCategory = useSelector(
    state => state.product.allSubCategory
  );

  const categoryId = params.category?.split('-').pop();
  const subCategoryId = params.subCategory?.split('-').pop();

  const subCategory = params.subCategory?.split('-');

  const subCategoryName = subCategory
    ?.slice(0, -1)
    .join(' ');

  // Fetch products
  const fetchProductdata = async (currentPage, signal) => {
    try {
      setLoading(true);

      const response = await Axios({
        ...SummaryApi.getProductByCategoryAndSubCategory,
        data: {
          categoryId,
          subCategoryId,
          page: currentPage,
          limit: LIMIT,
        },
        signal,
      });

      const responseData = response.data;

      if (responseData.success) {
        setData(prev =>
          currentPage === 1
            ? responseData.data
            : [...prev, ...responseData.data]
        );

        setTotalPage(
          Math.ceil(responseData.totalCount / LIMIT)
        );
      }

    } catch (error) {
      if (error.code !== 'ERR_CANCELED') {
        AxiosToastError(error);
      }
    } finally {
      setLoading(false);
    }
  };

  // Fetch products when category, subcategory or page changes
  useEffect(() => {
    if (!categoryId || !subCategoryId) return;

    const controller = new AbortController();

    fetchProductdata(page, controller.signal);

    return () => {
      controller.abort();
    };
  }, [categoryId, subCategoryId, page]);

  // Reset pagination when category/subcategory changes
  useEffect(() => {
    setPage(1);
    setData([]);
    setTotalPage(1);
  }, [categoryId, subCategoryId]);

  // Filter subcategories based on selected category
  useEffect(() => {
    const sub = AllSubCategory.filter(s =>
      s.category?.some(el => el._id === categoryId)
    );

    setDisplaySubCategory(sub);
  }, [categoryId, AllSubCategory]);

  // Load next page
  const handleLoadMore = () => {
    if (!loading && page < totalPage) {
      setPage(prev => prev + 1);
    }
  };

  return (
    <section className="sticky top-24 lg:top-20">
      <div className="w-full sticky top-24 mx-auto grid grid-cols-[90px_minmax(0,1fr)] md:grid-cols-[200px_minmax(0,1fr)] lg:grid-cols-[280px_minmax(0,1fr)]">

        {/* Subcategory Sidebar */}
        <div className="min-h-[88vh] max-h-[88vh] overflow-y-scroll grid gap-1 shadow-md scrollbarCustom bg-white py-2">

          {DisplaySubCatory.map((s) => {
            const link = `/${s?.category[0]?.name
              .replaceAll(' ', '-')
              .replaceAll(',', '-')
              .replaceAll('&', '-')}-${s?.category[0]?._id}/${s.name
              .replaceAll(' ', '-')
              .replaceAll(',', '-')
              .replaceAll('&', '-')}-${s._id}`;

            return (
              <Link
                key={s._id}
                to={link}
                className={`w-full p-2 lg:flex items-center lg:w-full lg:h-16 box-border lg:gap-4 border-b
                  hover:bg-green-100 cursor-pointer
                  ${subCategoryId === s._id ? 'bg-green-100' : ''}
                `}
              >
                <div className="w-fit max-w-28 mx-auto lg:mx-0 bg-white rounded box-border">
                  <img
                    src={s.image}
                    alt={s.name}
                    className="w-14 lg:h-14 lg:w-12 h-full object-scale-down"
                  />
                </div>

                <p className="-mt-6 lg:mt-0 text-xs text-center lg:text-left lg:text-base">
                  {s.name}
                </p>
              </Link>
            );
          })}

        </div>

        {/* Product Section */}
        <div className="min-h-[80vh] max-h-[80vh] w-full overflow-y-auto relative">

          <div className="bg-white shadow-md p-4 z-10 w-full">
            <h3 className="font-semibold">
              {subCategoryName}
            </h3>
          </div>

          <div className="min-h-[80vh] max-h-[80vh] overflow-y-auto relative">

            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 p-4 gap-4">

              {data.map((p, index) => (
                <CardProduct
                  data={p}
                  key={p._id + 'productSubCategory' + index}
                />
              ))}

            </div>

            {/* Loading */}
            {loading && <Loading />}

            {/* Load More Button */}
            {!loading && page < totalPage && data.length > 0 && (
              <div className="flex justify-center py-5">
                <button
                  onClick={handleLoadMore}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg"
                >
                  Load More
                </button>
              </div>
            )}

            {/* No Products */}
            {!loading && data.length === 0 && (
              <p className="text-center text-gray-500 py-10">
                No products found.
              </p>
            )}

            {/* All Products Loaded */}
            {!loading && data.length > 0 && page >= totalPage && (
              <p className="text-center text-gray-500 py-5">
                No more products.
              </p>
            )}

          </div>
        </div>

      </div>
    </section>
  );
};

export default ProductListPage;